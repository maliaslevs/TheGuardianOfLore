import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Plus, Trash2, Search, X, ArrowUp, ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getDirectionStyle } from '@/lib/useConlangFont';
import GlyphSvg from './GlyphSvg';
import GlyphDrawPad from './GlyphDrawPad';
import SpeakButton from './SpeakButton';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import { parseStrokes } from '@/lib/glyphStrokes';
import { confirmDelete } from '@/lib/dialogs';

export default function CharacterManager({ writingSystemId, characters, setCharacters, activeFontFamily, writingDirection }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const dirStyle = getDirectionStyle(writingDirection);

  const filtered = useMemo(() => {
    if (!search.trim()) return characters;
    const q = search.toLowerCase();
    return characters.filter(c =>
      c.name?.toLowerCase().includes(q) ||
      c.transliteration?.toLowerCase().includes(q) ||
      c.unicode_value?.toLowerCase().includes(q) ||
      c.glyph?.toLowerCase().includes(q) ||
      c.pronunciation?.toLowerCase().includes(q)
    );
  }, [characters, search]);

  const startNew = () => setEditing({
    name: '', transliteration: '', unicode_value: '', glyph: '', pronunciation: '', notes: '', sort_order: characters.length, drawn: [],
  });

  const saveCharacter = async () => {
    if (!editing.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        writing_system_id: writingSystemId,
        name: editing.name, transliteration: editing.transliteration,
        unicode_value: editing.unicode_value, glyph: editing.glyph,
        pronunciation: editing.pronunciation, notes: editing.notes,
        sort_order: editing.sort_order || 0,
        strokes: editing.drawn?.length ? JSON.stringify(editing.drawn) : '',
      };
      if (editing.id) {
        const updated = await base44.entities.WritingCharacter.update(editing.id, payload);
        setCharacters(prev => prev.map(c => c.id === editing.id ? updated : c));
      } else {
        const created = await base44.entities.WritingCharacter.create(payload);
        setCharacters(prev => [...prev, created]);
      }
      setEditing(null);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const deleteCharacter = async (id) => {
    const c = characters.find(x => x.id === id);
    if (!(await confirmDelete(`the character “${c?.name || c?.transliteration || ''}”`, 'Its drawing is deleted too. This cannot be undone.'))) return;
    await base44.entities.WritingCharacter.delete(id);
    setCharacters(prev => prev.filter(c => c.id !== id));
  };

  // move the character at `idx` to `target` (the arrows, or dragging it by its grip)
  const moveTo = async (idx, target) => {
    let sorted = [...characters].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    if (target < 0 || target >= sorted.length || target === idx) return;
    sorted = moveItem(sorted, idx, target);
    sorted.forEach((c, i) => { c.sort_order = i; });
    setCharacters(sorted);
    await base44.entities.WritingCharacter.bulkUpdate(
      sorted.map(c => ({ id: c.id, sort_order: c.sort_order }))
    );
  };

  const moveCharacter = (idx, dir) => moveTo(idx, idx + dir);
  // dragging only while the whole script is shown (not while searching)
  const canDrag = filtered.length === characters.length;
  const charSort = useDragSort({ onDrop: moveTo });

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search glyphs..." className="pl-9" />
        </div>
        <Button onClick={startNew} className="gap-2"><Plus className="h-4 w-4" /> Add Glyph</Button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {characters.length === 0 ? 'No glyphs yet. Add your first glyph!' : 'No matches found.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c, idx) => (
            <div key={c.id} {...(canDrag ? charSort.item(idx) : {})} onClick={() => setEditing({ ...c, drawn: parseStrokes(c.strokes) })} className="group flex cursor-pointer items-center gap-3 rounded-lg border p-3 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', ...(canDrag ? charSort.style(idx) : {}) }}>
              {canDrag && <DragHandle {...charSort.handle(idx)} className="-ml-1 opacity-0 group-hover:opacity-100" />}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-2xl" style={{ background: 'hsl(var(--muted))', fontFamily: activeFontFamily || 'inherit', ...dirStyle }}>
                {c.strokes ? <GlyphSvg strokes={c.strokes} size={36} /> : (c.glyph || '—')}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{c.name}</p>
                <p className="truncate text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {c.transliteration && <span className="font-mono">{c.transliteration}</span>}
                  {c.unicode_value && <span className="ml-2">{c.unicode_value}</span>}
                </p>
              </div>
              <SpeakButton ipa={c.pronunciation} />
              <div className="flex flex-col opacity-0 transition-opacity group-hover:opacity-100">
                <button onClick={(e) => { e.stopPropagation(); moveCharacter(idx, -1); }} className="p-0.5 hover:opacity-70"><ArrowUp className="h-3 w-3" /></button>
                <button onClick={(e) => { e.stopPropagation(); moveCharacter(idx, 1); }} className="p-0.5 hover:opacity-70"><ArrowDown className="h-3 w-3" /></button>
              </div>
              <button onClick={(e) => { e.stopPropagation(); deleteCharacter(c.id); }} className="p-1 hover:opacity-70"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setEditing(null)} />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{editing.id ? 'Edit Glyph' : 'New Glyph'}</h2>
              <Button variant="ghost" size="icon" onClick={() => setEditing(null)}><X className="h-5 w-5" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4 p-6">
              <div>
                <Label>Draw Glyph</Label>
                <div className="mt-1">
                  <GlyphDrawPad strokes={editing.drawn} onChange={(drawn) => setEditing((prev) => ({ ...prev, drawn }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Character Name</Label>
                  <Input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Alef" className="mt-1" autoFocus />
                </div>
                <div>
                  <Label>Transliteration</Label>
                  <Input value={editing.transliteration} onChange={e => setEditing({ ...editing, transliteration: e.target.value })} placeholder="e.g. a" className="mt-1 font-mono" />
                </div>
                <div>
                  <Label>Typed Glyph (optional)</Label>
                  <Input value={editing.glyph} onChange={e => setEditing({ ...editing, glyph: e.target.value })} placeholder="The character itself" className="mt-1 text-2xl text-center" style={{ fontFamily: activeFontFamily || 'inherit', ...dirStyle }} />
                </div>
                <div>
                  <Label>Unicode Value</Label>
                  <Input value={editing.unicode_value} onChange={e => setEditing({ ...editing, unicode_value: e.target.value })} placeholder="e.g. U+0041" className="mt-1 font-mono" />
                </div>
                <div>
                  <Label>Pronunciation (IPA)</Label>
                  <div className="mt-1 flex items-center gap-1">
                    <Input value={editing.pronunciation} onChange={e => setEditing({ ...editing, pronunciation: e.target.value })} placeholder="/a/" className="font-mono" />
                    <SpeakButton ipa={editing.pronunciation} />
                  </div>
                </div>
                <div>
                  <Label>Sort Order</Label>
                  <Input type="number" value={editing.sort_order || 0} onChange={e => setEditing({ ...editing, sort_order: parseInt(e.target.value) || 0 })} className="mt-1" />
                </div>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea value={editing.notes} onChange={e => setEditing({ ...editing, notes: e.target.value })} placeholder="Notes..." className="mt-1" />
              </div>
              {editing.glyph && (
                <div className="rounded-lg border p-4 text-center" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <p className="mb-2 text-xs uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>Preview</p>
                  <span className="text-6xl" style={{ fontFamily: activeFontFamily || 'inherit', ...dirStyle }}>{editing.glyph}</span>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveCharacter} disabled={saving || !editing.name.trim()}>{saving ? 'Saving...' : 'Save'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}