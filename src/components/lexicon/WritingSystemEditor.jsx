import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const SCRIPT_TYPES = [
  { value: 'alphabet', label: 'Alphabet — individual consonants and vowels (e.g. Latin, Greek)' },
  { value: 'abjad', label: 'Abjad — consonants only, vowels implied (e.g. Arabic, Hebrew)' },
  { value: 'abugida', label: 'Abugida — consonant-vowel units with modifications (e.g. Devanagari)' },
  { value: 'syllabary', label: 'Syllabary — full syllable symbols (e.g. Japanese Kana)' },
  { value: 'logography', label: 'Logography — whole-word/morpheme symbols (e.g. Chinese)' },
  { value: 'mixed', label: 'Mixed — combination of multiple types' },
  { value: 'custom', label: 'Custom — other or experimental system' },
];

const DIRECTIONS = [
  { value: 'ltr', label: 'Left-to-Right' },
  { value: 'rtl', label: 'Right-to-Left' },
  { value: 'ttb', label: 'Top-to-Bottom' },
  { value: 'btt', label: 'Bottom-to-Top' },
];

export default function WritingSystemEditor({ onSave, onClose, existing }) {
  const [form, setForm] = useState({
    name: '', description: '', script_type: 'alphabet', writing_direction: 'ltr', notes: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setForm({
        name: existing.name || '', description: existing.description || '',
        script_type: existing.script_type || 'alphabet', writing_direction: existing.writing_direction || 'ltr',
        notes: existing.notes || '',
      });
    }
  }, [existing]);

  const submit = () => {
    if (!form.name.trim()) return;
    setSaving(true);
    onSave(form);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {existing ? 'Edit Writing System' : 'New Writing System'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-6">
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Vothric Script" className="mt-1" autoFocus />
          </div>
          <div>
            <Label>Description</Label>
            <Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Brief description..." className="mt-1" />
          </div>
          <div>
            <Label>Script Type</Label>
            <select value={form.script_type} onChange={e => setForm({ ...form, script_type: e.target.value })} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
              {SCRIPT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <Label>Writing Direction</Label>
            <select value={form.writing_direction} onChange={e => setForm({ ...form, writing_direction: e.target.value })} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
              {DIRECTIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Notes about this writing system..." className="mt-1" />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !form.name.trim()}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </div>
  );
}