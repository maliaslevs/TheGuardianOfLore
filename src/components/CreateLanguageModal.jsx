import React, { useState } from 'react';
import { X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const DEFAULT_POS = [
  { name: 'Noun', gloss: 'n', color: '#3B82F6' },
  { name: 'Verb', gloss: 'v', color: '#10B981' },
  { name: 'Adjective', gloss: 'adj', color: '#F59E0B' },
  { name: 'Adverb', gloss: 'adv', color: '#8B5CF6' },
  { name: 'Pronoun', gloss: 'pron', color: '#EC4899' },
  { name: 'Preposition', gloss: 'prep', color: '#06B6D4' },
  { name: 'Conjunction', gloss: 'conj', color: '#EF4444' },
  { name: 'Interjection', gloss: 'intj', color: '#6B7280' },
];

const DEFAULT_PHONOLOGY = {
  consonants: ['p', 't', 'k', 'b', 'd', 'g', 'm', 'n', 's', 'l', 'r', 'h'],
  vowels: ['a', 'e', 'i', 'o', 'u'],
  syllableStructures: ['CV', 'CVC', 'V'],
};

export default function CreateLanguageModal({ universes, worlds, startWorld = '', onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [universeId, setUniverseId] = useState(universes[0]?.id || '');
  const [worldId, setWorldId] = useState(startWorld);
  const [saving, setSaving] = useState(false);

  const filteredWorlds = worlds.filter(w => w.universe_id === universeId);

  const handleSubmit = async () => {
    if (!name.trim() || !universeId) return;
    setSaving(true);
    try {
      const created = await base44.entities.Language.create({
        name,
        description,
        universe_id: universeId,
        world_id: worldId,
        parts_of_speech: JSON.stringify(DEFAULT_POS),
        phonology: JSON.stringify(DEFAULT_PHONOLOGY),
        grammar: JSON.stringify([]),
        orthography: JSON.stringify({ rules: [], defaultPronunciation: '' }),
        phrasebook: JSON.stringify([]),
      });
      onCreated(created.id);
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>New Language</h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <Label>Language Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Eldrin, Vothric, Syyr..." autoFocus className="mt-1" />
          </div>
          <div>
            <Label>Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="A brief description..." className="mt-1" />
          </div>
          <div>
            <Label>Universe</Label>
            <select value={universeId} onChange={e => { setUniverseId(e.target.value); setWorldId(''); }} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
              <option value="">— Select —</option>
              {universes.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          {filteredWorlds.length > 0 && (
            <div>
              <Label>World (optional)</Label>
              <select value={worldId} onChange={e => setWorldId(e.target.value)} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                <option value="">— Universe-level —</option>
                {filteredWorlds.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !name.trim() || !universeId}>{saving ? 'Creating...' : 'Create'}</Button>
        </div>
      </div>
    </div>
  );
}