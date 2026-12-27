import React, { useState } from 'react';
import { Plus, Trash2, Pencil, X, Puzzle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { confirmDelete } from '@/lib/dialogs';

const AFFIX_TYPES = [
  { value: 'prefix', label: 'Prefix', placeholder: 'ka-' },
  { value: 'suffix', label: 'Suffix', placeholder: '-an' },
  { value: 'infix', label: 'Infix', placeholder: '-t-' },
  { value: 'circumfix', label: 'Circumfix', placeholder: 'ka...an' },
  { value: 'interfix', label: 'Interfix', placeholder: '-o-' },
];

export default function AffixPanel({ affixes, setAffixes, languageId, universeId }) {
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const startNew = () => setEditing({
    name: '', form: '', type: 'prefix', meaning: '',
    grammatical_function: '', notes: '', example_usage: '',
  });

  const saveAffix = async () => {
    if (!editing.form.trim()) return;
    setSaving(true);
    try {
      if (editing.id) {
        const updated = await base44.entities.Affix.update(editing.id, {
          name: editing.name, form: editing.form, type: editing.type,
          meaning: editing.meaning, grammatical_function: editing.grammatical_function,
          notes: editing.notes, example_usage: editing.example_usage,
        });
        setAffixes(prev => prev.map(a => a.id === editing.id ? updated : a));
      } else {
        const created = await base44.entities.Affix.create({
          ...editing, language_id: languageId, universe_id: universeId,
        });
        setAffixes(prev => [...prev, created]);
      }
      setEditing(null);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const deleteAffix = async (id) => {
    const a = affixes.find(x => x.id === id);
    if (!(await confirmDelete(`the affix “${a?.form || a?.name || ''}”`, 'Words already built with it are not changed. This cannot be undone.'))) return;
    try {
      await base44.entities.Affix.delete(id);
      setAffixes(prev => prev.filter(a => a.id !== id));
    } catch (err) { console.error(err); }
  };

  const grouped = AFFIX_TYPES.map(t => ({ ...t, items: affixes.filter(a => a.type === t.value) }));

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Define reusable grammatical building blocks — prefixes, suffixes, infixes, and more.
        </p>
        <Button onClick={startNew} className="gap-2"><Plus className="h-4 w-4" /> Add Affix</Button>
      </div>

      {affixes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16" style={{ borderColor: 'hsl(var(--border))' }}>
          <Puzzle className="mb-3 h-12 w-12 opacity-20" />
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No affixes yet. Add your first affix to start building derived words.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(group => group.items.length > 0 && (
            <div key={group.value}>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {group.label}s
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map(affix => (
                  <div key={affix.id} className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-lg" style={{ color: 'hsl(var(--foreground))' }}>{affix.form}</span>
                          {affix.name && <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{affix.name}</span>}
                        </div>
                        {affix.meaning && <p className="mt-1 text-sm" style={{ color: 'hsl(var(--foreground))' }}>{affix.meaning}</p>}
                        {affix.grammatical_function && (
                          <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{affix.grammatical_function}</p>
                        )}
                        {affix.example_usage && (
                          <p className="mt-1 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>e.g. {affix.example_usage}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button onClick={() => setEditing(affix)} className="p-1 hover:opacity-70"><Pencil className="h-3.5 w-3.5" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
                        <button onClick={() => deleteAffix(affix.id)} className="p-1 hover:opacity-70"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit/Create modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setEditing(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
                <Puzzle className="h-5 w-5" /> {editing.id ? 'Edit Affix' : 'New Affix'}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setEditing(null)}><X className="h-5 w-5" /></Button>
            </div>
            <div className="grid grid-cols-2 gap-4 p-6">
              <div>
                <Label>Name</Label>
                <Input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Negation prefix" className="mt-1" />
              </div>
              <div>
                <Label>Form</Label>
                <Input value={editing.form} onChange={e => setEditing({ ...editing, form: e.target.value })} placeholder="e.g. ka-" className="mt-1 font-mono" autoFocus />
              </div>
              <div>
                <Label>Type</Label>
                <select value={editing.type} onChange={e => setEditing({ ...editing, type: e.target.value })} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                  {AFFIX_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <Label>Meaning</Label>
                <Input value={editing.meaning} onChange={e => setEditing({ ...editing, meaning: e.target.value })} placeholder="e.g. opposite" className="mt-1" />
              </div>
              <div>
                <Label>Grammatical Function</Label>
                <Input value={editing.grammatical_function} onChange={e => setEditing({ ...editing, grammatical_function: e.target.value })} placeholder="e.g. negation" className="mt-1" />
              </div>
              <div>
                <Label>Example Usage</Label>
                <Input value={editing.example_usage} onChange={e => setEditing({ ...editing, example_usage: e.target.value })} placeholder="e.g. kalum = darkness" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Notes</Label>
                <Input value={editing.notes} onChange={e => setEditing({ ...editing, notes: e.target.value })} placeholder="Additional notes…" className="mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveAffix} disabled={saving || !editing.form.trim()}>{saving ? 'Saving…' : 'Save'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}