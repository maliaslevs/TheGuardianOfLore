import React, { useEffect, useMemo, useState } from 'react';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import { FileText, Plus, Trash2, ChevronUp, ChevronDown, X, RotateCcw, Database, ListPlus, Copy } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LORE_CARD_CATEGORIES, sourceNames } from '@/lib/loreCategoryList';
import LoreSourceSelect from '@/components/lore/LoreSourceSelect';
import NameDialog from '@/components/NameDialog';
import useLoreCategories from '@/hooks/useLoreCategories';
import { parsePlanetTemplates, FIELD_KINDS, usualFields, usualBehaviour, keyCategory, keyOpts, keySpeciesKind, SPECIES_TEMPLATE_KINDS } from '@/lib/planetTemplates';
import { isDateField } from '@/lib/loreDates';
import SectionHeader from './SectionHeader';
import SaveBar from './SaveBar';

const muted = { color: 'hsl(var(--muted-foreground))' };
const border = { borderColor: 'hsl(var(--border))' };
const fg = { color: 'hsl(var(--foreground))' };

// A dropdown's choices: each one editable in place, removable, and movable;
// type a new one (or several, separated by commas) to add it.
function ChoiceEditor({ choices, multi, onChange, onMulti }) {
  const [adding, setAdding] = useState('');
  const set = (i, v) => onChange(choices.map((c, k) => (k === i ? v : c)));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= choices.length) return; const n = [...choices]; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const sort = useDragSort({ onMove: (from, to) => onChange(moveItem(choices, from, to)) });
  const add = () => {
    const more = adding.split(',').map((x) => x.trim()).filter((x) => x && !choices.includes(x));
    if (more.length) onChange([...choices, ...more]);
    setAdding('');
  };
  return (
    <div className="mt-2 rounded-md border p-2" style={border}>
      <p className="mb-1.5 text-[11px] font-medium" style={muted}>Dropdown choices</p>
      <div className="mb-2 flex flex-wrap gap-1">
        {choices.length === 0 && <span className="text-xs" style={muted}>None yet: add some below.</span>}
        {choices.map((c, i) => (
          <span key={i} {...sort.item(i)} className="group inline-flex items-center gap-0.5 rounded-full border py-0.5 pl-1 pr-1 text-xs" style={{ ...border, ...fg, ...sort.style(i) }}>
            <DragHandle {...sort.handle(i)} size="h-3 w-3" className="opacity-50" />
            <input value={c} onChange={(e) => set(i, e.target.value)} onBlur={(e) => { if (!e.target.value.trim()) onChange(choices.filter((_, k) => k !== i)); }}
              size={Math.max(2, c.length + 1)} className="bg-transparent outline-none" title="Click to rename" />
            <button type="button" onClick={() => move(i, -1)} className="rounded opacity-0 group-hover:opacity-60" title="Move earlier"><ChevronUp className="h-3 w-3 -rotate-90" /></button>
            <button type="button" onClick={() => move(i, 1)} className="rounded opacity-0 group-hover:opacity-60" title="Move later"><ChevronDown className="h-3 w-3 -rotate-90" /></button>
            <button type="button" onClick={() => onChange(choices.filter((_, k) => k !== i))} className="rounded opacity-50 hover:opacity-100" title="Remove this choice"><X className="h-3 w-3" /></button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="Add a choice (or several, with commas)" className="h-8 flex-1" />
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={!adding.trim()}>Add</Button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs" style={fg}>
        <input type="checkbox" checked={multi} onChange={(e) => onMulti(e.target.checked)} /> Several can be picked
      </label>
    </div>
  );
}

// The fields new lore cards on this planet start with, for each kind of card:
// one list holding the usual fields and the planet's own, in order.
export default function LoreTemplatesSection({ world, onWorldChange }) {
  const [templates, setTemplates] = useState(() => parsePlanetTemplates(world.lore_templates));
  const [key, setKey] = useState('character');
  const [customs, setCustoms] = useState([]);
  const cats = useLoreCategories();
  const [newCategory, setNewCategory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  // Other planets with templates of their own, to copy from.
  const [donors, setDonors] = useState([]);
  const [donorId, setDonorId] = useState('');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    Promise.all([base44.entities.World.list('name', 1000), base44.entities.Universe.list('name', 500).catch(() => [])])
      .then(([worlds, universes]) => {
        const uName = Object.fromEntries(universes.map((u) => [u.id, u.name]));
        setDonors(worlds
          .filter((w) => w.id !== world.id && Object.keys(parsePlanetTemplates(w.lore_templates)).length)
          .map((w) => ({ id: w.id, name: w.name || 'Unnamed planet', universe: uName[w.universe_id] || '', same: w.universe_id === world.universe_id, templates: parsePlanetTemplates(w.lore_templates) }))
          .sort((a, b) => (a.same === b.same ? `${a.universe} ${a.name}`.localeCompare(`${b.universe} ${b.name}`) : a.same ? -1 : 1)));
      }).catch(() => {});
  }, [world.id, world.universe_id]);
  const donor = donors.find((d) => d.id === donorId);
  const copyFrom = (all) => {
    if (!donor) return;
    setSaved(false);
    const pick = (o) => JSON.parse(JSON.stringify(o));
    if (all) setTemplates((prev) => ({ ...prev, ...pick(donor.templates) }));
    else if (donor.templates[key]) setTemplates((prev) => ({ ...prev, [key]: pick(donor.templates[key]) }));
    setCopied(all ? `Copied every template from ${donor.name}.` : `Copied this kind's template from ${donor.name}.`);
  };

  // The planet's own card categories (made in the Lore Library) can have templates too.
  useEffect(() => {
    base44.entities.LoreEntry.filter({ world_id: world.id }, 'title', 2000)
      .then((list) => setCustoms([...new Set(list.filter((e) => e.category === 'custom' && e.custom_category).map((e) => e.custom_category.trim()))].sort()))
      .catch(() => {});
  }, [world.id]);

  // your own categories: those made in the Lore Library (even with no cards
  // yet), those on this planet's cards, and any that already have a template
  const ownNames = useMemo(() => [...new Set([
    ...cats.names, ...customs,
    ...Object.keys(templates).filter((k) => k.startsWith('custom:')).map((k) => k.slice(7)),
  ].map((n) => n.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [cats.names, customs, templates]);
  const options = useMemo(() => [
    // species cards: sentient species, then flora and fauna (their cards stay
    // in the Lore Library's Species section)
    ...LORE_CARD_CATEGORIES.flatMap((c) => (c.value === 'species'
      ? [{ key: 'species', label: 'Species (sentient peoples)' }, ...SPECIES_TEMPLATE_KINDS.map((k) => ({ key: k.key, label: `   ${k.label}` }))]
      : [{ key: c.value, label: c.label }])),
    ...ownNames.map((name) => ({ key: `custom:${name}`, label: `✨ ${name} (your category)` })),
  ], [ownNames]);
  const cat = keyCategory(key);
  const usual = useMemo(() => usualFields(cat, keyOpts(key)), [cat, key]);
  // a kind of card with no template yet starts from its usual fields
  const t = templates[key] || { v: 2, fields: usual, removed: [] };
  const setT = (patch) => { setSaved(false); setTemplates((prev) => ({ ...prev, [key]: { ...t, ...patch } })); };
  const setField = (i, patch) => setT({ fields: t.fields.map((f, k) => (k === i ? { ...f, ...patch } : f)) });
  const moveField = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= t.fields.length) return;
    const next = [...t.fields];
    [next[i], next[j]] = [next[j], next[i]];
    setT({ fields: next });
  };
  const fieldSort = useDragSort({ onMove: (from, to) => setT({ fields: moveItem(t.fields, from, to) }) });
  const removeField = (i) => {
    const f = t.fields[i];
    setT({ fields: t.fields.filter((_, k) => k !== i), removed: f.builtIn ? [...new Set([...t.removed, f.name])] : t.removed });
  };
  const addBack = (name) => setT({ fields: [...t.fields, ...usual.filter((u) => u.name === name)], removed: t.removed.filter((n) => n !== name) });
  const resetKind = () => { setSaved(false); setTemplates((prev) => { const n = { ...prev }; delete n[key]; return n; }); };
  const removedUsual = usual.filter((u) => !t.fields.some((f) => f.name === u.name));
  // Is this kind's template just the usual fields, untouched?
  const isUsual = (k) => {
    const tt = templates[k];
    if (!tt) return true;
    const u = usualFields(keyCategory(k), keyOpts(k));
    return !tt.removed.length && tt.fields.length === u.length && tt.fields.every((f, i) => f.builtIn && f.name === u[i].name && f.kind === 'auto' && !f.value);
  };

  const save = async () => {
    setSaving(true);
    // only kinds of card that differ from the usual are kept
    const clean = Object.fromEntries(Object.entries(templates)
      .filter(([k]) => !isUsual(k))
      .map(([k, v]) => [k, {
        v: 2,
        removed: v.removed,
        fields: v.fields.filter((f) => f.name.trim()).map((f) => ({ ...f, name: f.name.trim(), choices: (f.choices || []).map((c) => c.trim()).filter(Boolean) })),
      }]));
    const lore_templates = JSON.stringify(clean);
    try {
      await base44.entities.World.update(world.id, { lore_templates });
      onWorldChange?.({ ...world, lore_templates });
      setSaved(true);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <>
      <SectionHeader icon={FileText} title="Lore card templates"
        desc="Choose the fields each kind of lore card starts with on this planet, in order: keep or remove the usual ones, add your own, and set what each field's dropdown offers. New cards open with these; cards you already have gain any new fields when you next edit them." />

      <label className="mb-1 block text-xs font-medium" style={muted}>Kind of card</label>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select value={key} onChange={(e) => (e.target.value === '__new__' ? setNewCategory(true) : setKey(e.target.value))} className="h-9 w-full max-w-sm rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }}>
          {options.map((o) => <option key={o.key} value={o.key}>{o.label}{isUsual(o.key) ? '' : ' •'}</option>)}
          <option value="__new__">+ New category…</option>
        </select>
        {!isUsual(key) && (
          <button type="button" onClick={resetKind} className="flex items-center gap-1 text-xs underline" style={muted} title="Go back to the usual fields for this kind of card">
            <RotateCcw className="h-3.5 w-3.5" /> Back to the usual fields
          </button>
        )}
      </div>

      {donors.length > 0 && (
        <div className="mb-4 rounded-lg border p-3" style={border}>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={muted}><Copy className="h-3.5 w-3.5" /> Copy templates from another planet</p>
          <div className="flex flex-wrap items-center gap-2">
            <select value={donorId} onChange={(e) => { setDonorId(e.target.value); setCopied(''); }} className="h-8 min-w-[12rem] flex-1 rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }}>
              <option value="">— Choose a planet —</option>
              {donors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.same ? '' : d.universe ? ` (${d.universe})` : ''} · {Object.keys(d.templates).length} kind{Object.keys(d.templates).length === 1 ? '' : 's'}</option>)}
            </select>
            <Button type="button" variant="outline" size="sm" onClick={() => copyFrom(false)} disabled={!donor?.templates[key]}
              title={donor && !donor.templates[key] ? 'That planet has no template of its own for this kind of card' : 'Replace this kind of card’s fields with that planet’s'}>
              This kind only
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => copyFrom(true)} disabled={!donor} title="Bring in every kind of card that planet has a template for">
              All its templates
            </Button>
          </div>
          {donor && (
            <p className="mt-1.5 text-[11px]" style={muted}>
              It has templates for: {Object.keys(donor.templates).map((k) => options.find((o) => o.key === k)?.label || (k.startsWith('custom:') ? `✨ ${k.slice(7)}` : k)).join(', ')}.
              {' '}Copying replaces this planet’s template for those kinds; nothing changes until you save.
            </p>
          )}
          {copied && <p className="mt-1 text-[11px] font-medium" style={fg}>{copied} Save to keep it.</p>}
        </div>
      )}

      {newCategory && (
        <NameDialog label="New Lore Category" onCancel={() => setNewCategory(false)}
          onSubmit={async (n) => { setNewCategory(false); setKey(`custom:${await cats.add(n)}`); }} />
      )}
      {keyCategory(key) === 'species' && (
        <p className="mb-3 rounded-md border p-2 text-xs" style={{ ...border, ...muted }}>
          {key === 'species'
            ? 'Sentient species cards start with these fields. Flora and fauna have templates of their own; all three stay in the Species section of the Lore Library.'
            : `${key === 'species:plant' ? 'Plant' : 'Animal'} species cards start with these fields. They stay in the Species section of the Lore Library.`}
          {key !== 'species' && !templates[key] && !isUsual('species') && ' Until you save this one, they use the Species template.'}
        </p>
      )}
      {key.startsWith('custom:') && t.fields.length === 0 && !templates[key] && (
        <p className="mb-3 rounded-md border p-2 text-xs" style={{ ...border, ...muted }}>
          “{key.slice(7)}” is your own category, so it has no usual fields. Add the fields its cards should start with below, then save.
        </p>
      )}
      <p className="mb-2 text-xs font-medium" style={muted}>Fields, in order</p>
      <div className="space-y-2">
        {t.fields.length === 0 && <p className="text-sm" style={muted}>No fields. Add one below, or add back a usual field.</p>}
        {t.fields.map((f, i) => {
          const usualB = f.builtIn ? usualBehaviour(cat, f.name, keySpeciesKind(key)) : null;
          const fromCards = usualB?.type === 'database';
          // what the field does when left "as usual"
          const asUsual = !usualB ? '' : fromCards ? 'A list of your lore cards' : usualB.type === 'choice' ? `Dropdown (${usualB.choices.length} usual choices)` : isDateField(f.name) ? 'Date' : 'Text';
          const editChoices = () => setField(i, { kind: 'choice', choices: usualB?.type === 'choice' ? [...usualB.choices] : f.choices, multi: usualB?.type === 'choice' ? usualB.multi : f.multi });
          return (
            <div key={`${f.builtIn ? 'u' : 'c'}:${i}`} {...fieldSort.item(i)} className="rounded-lg border p-2" style={{ ...border, ...fieldSort.style(i) }}>
              <div className="flex flex-wrap items-center gap-2">
                <DragHandle {...fieldSort.handle(i)} className="p-0.5" />
                {f.builtIn ? (
                  <span className="flex min-w-[10rem] flex-1 items-center gap-2 text-sm font-medium" style={fg}>
                    {f.name}
                    <span className="rounded-full border px-1.5 py-0 text-[10px] font-normal" style={{ ...border, ...muted }}>usual</span>
                  </span>
                ) : (
                  <Input value={f.name} onChange={(e) => setField(i, { name: e.target.value })} placeholder="Field name, e.g. Allegiance" className="h-8 min-w-[10rem] flex-1" />
                )}
                {fromCards ? (
                  <span className="flex items-center gap-1 text-xs" style={muted} title="Its choices come from your lore cards, so they can't be edited here">
                    <Database className="h-3.5 w-3.5" /> From your {sourceNames(usualB.cfg.from || []) || 'cards and places'}
                  </span>
                ) : (
                  <select value={f.kind} onChange={(e) => (e.target.value === 'choice' && f.kind !== 'choice' ? editChoices() : setField(i, { kind: e.target.value }))}
                    className="h-8 rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }}>
                    {f.builtIn && <option value="auto">As usual: {asUsual}</option>}
                    {FIELD_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                  </select>
                )}
                <button type="button" onClick={() => moveField(i, -1)} disabled={i === 0} className="rounded p-1 disabled:opacity-30" title="Move up"><ChevronUp className="h-4 w-4" style={muted} /></button>
                <button type="button" onClick={() => moveField(i, 1)} disabled={i === t.fields.length - 1} className="rounded p-1 disabled:opacity-30" title="Move down"><ChevronDown className="h-4 w-4" style={muted} /></button>
                <button type="button" onClick={() => removeField(i)} className="rounded p-1" title={f.builtIn ? 'Remove this usual field (you can add it back)' : 'Remove this field'}>
                  <Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} />
                </button>
              </div>
              {f.kind === 'auto' && usualB?.type === 'choice' && (
                <button type="button" onClick={editChoices} className="mt-2 flex items-center gap-1 text-xs underline" style={fg}>
                  <ListPlus className="h-3.5 w-3.5" /> Edit the dropdown’s choices
                </button>
              )}
              {f.kind === 'choice' && (
                <ChoiceEditor choices={f.choices} multi={f.multi}
                  onChange={(choices) => setField(i, { choices })} onMulti={(multi) => setField(i, { multi })} />
              )}
              {f.kind === 'date' && <p className="mt-2 text-xs" style={muted}>Picked from this planet’s calendar on each card.</p>}
              {f.kind === 'planet' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>🪐 A dropdown of the planets in this universe; each one opens its planet.</span>
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                </div>
              )}
              {f.kind === 'language' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>🗣️ A dropdown of the languages in this universe (this planet’s first); each one opens its language page.</span>
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                </div>
              )}
              {f.kind === 'trade' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>📦 A dropdown of the economy’s trade products (this planet’s Resource Bank first); each one opens its resource page.</span>
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                </div>
              )}
              {f.kind === 'currency' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>🪙 A dropdown of the economy’s currencies (this planet’s first); each one opens its resource page.</span>
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                </div>
              )}
              {f.kind === 'career' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>💼 A dropdown of the careers in the Resource Banks (this planet’s first, by job group); each one opens its career.</span>
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                </div>
              )}
              {f.kind === 'card' && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md border p-2" style={border}>
                  <span className="text-xs" style={muted}>Search lore cards in</span>
                  <LoreSourceSelect value={f.from?.[0] || ''} onChange={(v) => setField(i, { from: [v] })} extraNames={ownNames} />
                  <label className="flex items-center gap-2 text-xs" style={fg}>
                    <input type="checkbox" checked={!!f.multi} onChange={(e) => setField(i, { multi: e.target.checked })} /> Several can be picked
                  </label>
                  {!f.from?.length && <span className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>Choose a category</span>}
                </div>
              )}
              {!fromCards && f.kind !== 'date' && f.kind !== 'card' && f.kind !== 'planet' && f.kind !== 'language' && f.kind !== 'trade' && f.kind !== 'currency' && f.kind !== 'career' && !(f.kind === 'auto' && isDateField(f.name)) && (
                <Input value={f.value || ''} onChange={(e) => setField(i, { value: e.target.value })}
                  placeholder={f.kind === 'long' ? 'Starting text (optional)' : 'Starting value (optional)'} className="mt-2 h-8" />
              )}
            </div>
          );
        })}
      </div>
      <Button type="button" variant="outline" size="sm" className="mt-3 gap-1"
        onClick={() => setT({ fields: [...t.fields, { name: '', builtIn: false, kind: 'text', choices: [], multi: false, value: '' }] })}>
        <Plus className="h-4 w-4" /> Add a field
      </Button>

      {removedUsual.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 text-xs font-medium" style={muted}>Usual fields you’ve removed</p>
          <div className="flex flex-wrap gap-1">
            {removedUsual.map((u) => (
              <button key={u.name} type="button" onClick={() => addBack(u.name)} className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }}
                title="Add this field back to the end of the list">
                <Plus className="h-3 w-3" /> {u.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs" style={muted}>Date fields (and any field with “date” in its name, like “Founding Date”) use this planet’s calendar. Any dropdown also takes values typed in. Cards can still have fields added by hand.</p>

      <SaveBar onSave={save} saving={saving} saved={saved} />
    </>
  );
}
