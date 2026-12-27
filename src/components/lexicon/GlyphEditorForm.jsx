import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GlyphDrawPad from './GlyphDrawPad';
import { parseStrokes } from '@/lib/glyphStrokes';

// Draw a character and assign the sound or letter pairing it stands for.
export default function GlyphEditorForm({ character, onSave, onCancel, onDelete }) {
  const [sound, setSound] = useState(character?.transliteration || '');
  const [name, setName] = useState(character?.name || '');
  const [strokes, setStrokes] = useState(parseStrokes(character?.strokes));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await onSave({ transliteration: sound.trim(), name: name.trim() || sound.trim(), strokes: JSON.stringify(strokes) });
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <GlyphDrawPad strokes={strokes} onChange={setStrokes} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Sound / letters</Label>
          <Input value={sound} onChange={(e) => setSound(e.target.value)} placeholder='e.g. sh' className="mt-1 font-mono" />
        </div>
        <div>
          <Label>Name (optional)</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Shin" className="mt-1" />
        </div>
      </div>
      <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Separate several spellings with commas, e.g. "sh, ʃ".</p>
      <div className="flex gap-2">
        {onDelete && <Button variant="ghost" className="text-destructive" onClick={onDelete}>Delete</Button>}
        <div className="flex-1" />
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={save} disabled={saving || !sound.trim() || strokes.length === 0}>{saving ? 'Saving...' : 'Save Glyph'}</Button>
      </div>
    </div>
  );
}