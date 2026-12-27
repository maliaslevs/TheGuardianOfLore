import React, { useState } from 'react';
import { Plus, Brush } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import GlyphSvg from './GlyphSvg';
import GlyphEditorForm from './GlyphEditorForm';
import SoundWriter from './SoundWriter';

// Draw custom characters for sounds and letter pairings, then write with them.
export default function FontCreator({ writingSystemId, characters, setCharacters }) {
  const [editing, setEditing] = useState(null); // {} = new, record = edit
  const drawn = characters.filter((c) => c.strokes);

  const save = async (data) => {
    if (editing.id) {
      const updated = await base44.entities.WritingCharacter.update(editing.id, data);
      setCharacters((prev) => prev.map((c) => (c.id === editing.id ? updated : c)));
    } else {
      const created = await base44.entities.WritingCharacter.create({ ...data, writing_system_id: writingSystemId, sort_order: characters.length });
      setCharacters((prev) => [...prev, created]);
    }
    setEditing(null);
  };

  const remove = async () => {
    await base44.entities.WritingCharacter.delete(editing.id);
    setCharacters((prev) => prev.filter((c) => c.id !== editing.id));
    setEditing(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{editing ? (editing.id ? 'Edit Glyph' : 'Draw a Glyph') : 'Drawn Glyphs'}</h3>
          {!editing && <Button size="sm" onClick={() => setEditing({})} className="gap-1"><Plus className="h-3.5 w-3.5" /> Draw</Button>}
        </div>
        {editing ? (
          <GlyphEditorForm key={editing.id || 'new'} character={editing} onSave={save} onCancel={() => setEditing(null)} onDelete={editing.id ? remove : null} />
        ) : drawn.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <Brush className="mb-3 h-10 w-10 opacity-20" />
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Draw a character for a sound like "a" or a pairing like "sh".</p>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {drawn.map((c) => (
              <button key={c.id} onClick={() => setEditing(c)} className="flex flex-col items-center gap-1 rounded-lg border p-2 hover:bg-[hsl(var(--muted))]"
                style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                <GlyphSvg strokes={c.strokes} size={44} />
                <span className="font-mono text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{c.transliteration}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <SoundWriter characters={characters} />
    </div>
  );
}