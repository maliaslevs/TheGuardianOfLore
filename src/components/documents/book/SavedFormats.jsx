import React, { useEffect, useState } from 'react';
import { Save, Trash2, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { promptDialog, confirmDialog } from '@/lib/dialogs';
import { toast } from '@/components/ui/use-toast';
import { formatBook } from '@/lib/book/settings';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const border = { borderColor: 'hsl(var(--sidebar-border))' };

// What a format keeps: how the pages and text look, not this document's own pictures, author or numbering.
const formatOf = (ps) => ({ ...ps, book: formatBook(ps.book || {}) });

// Save the current page and text setup under a name, and use it on any document.
export default function SavedFormats({ ps, onApply }) {
  const [formats, setFormats] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { base44.entities.DocumentFormat.list('name', 500).then(setFormats).catch(() => setFormats([])); }, []);

  const save = async () => {
    const name = await promptDialog({ title: 'Save this format', message: 'Name for the format:', defaultValue: 'My format', confirmLabel: 'Save' });
    if (!name?.trim()) return;
    setSaving(true);
    try {
      const made = await base44.entities.DocumentFormat.create({ name: name.trim(), settings: JSON.stringify(formatOf(ps)) });
      setFormats((f) => [...(f || []), made].sort((x, y) => x.name.localeCompare(y.name)));
      toast({ title: `Saved “${made.name}”`, description: 'Use it on any document from Saved formats.' });
    } catch (e) {
      toast({ title: 'The format was not saved', description: e.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };
  const apply = (f) => { onApply(JSON.parse(f.settings)); toast({ title: `Used “${f.name}”` }); };
  const remove = async (f) => {
    if (!(await confirmDialog({ title: `Delete the format “${f.name}”?`, message: 'Documents that use it keep their look.', danger: true }))) return;
    await base44.entities.DocumentFormat.delete(f.id);
    setFormats((list) => list.filter((x) => x.id !== f.id));
  };

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Saved formats</p>
      {formats === null ? <p className="text-[11px]" style={muted}>Loading…</p> : !formats.length ? <p className="text-[11px]" style={muted}>None yet. Save this document's page, text and book design to reuse them.</p> : (
        <ul className="space-y-1">
          {formats.map((f) => (
            <li key={f.id} className="flex items-center gap-1">
              <button type="button" onClick={() => apply(f)} title="Use this format" className="min-w-0 flex-1 truncate rounded-md border px-2 py-1 text-left text-xs hover:bg-[hsl(var(--muted))]" style={{ ...fg, ...border }}>{f.name}</button>
              <button type="button" onClick={() => remove(f)} title="Delete this format" aria-label={`Delete ${f.name}`} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={muted}><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={save} disabled={saving} className="flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] disabled:opacity-50" style={{ ...fg, ...border }}>
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save this format
      </button>
    </div>
  );
}