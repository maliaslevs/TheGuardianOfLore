import React, { useState } from 'react';
import { Plus, Trash2, X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function PhonologyPanel({ phonology, onUpdate }) {
  const [newConsonant, setNewConsonant] = useState('');
  const [newVowel, setNewVowel] = useState('');
  const [newStructure, setNewStructure] = useState('');
  const [generated, setGenerated] = useState([]);

  const p = phonology || { consonants: [], vowels: [], syllableStructures: [] };

  const addConsonant = () => {
    if (!newConsonant.trim()) return;
    onUpdate({ ...p, consonants: [...p.consonants, newConsonant.trim()] });
    setNewConsonant('');
  };
  const removeConsonant = (idx) => onUpdate({ ...p, consonants: p.consonants.filter((_, i) => i !== idx) });

  const addVowel = () => {
    if (!newVowel.trim()) return;
    onUpdate({ ...p, vowels: [...p.vowels, newVowel.trim()] });
    setNewVowel('');
  };
  const removeVowel = (idx) => onUpdate({ ...p, vowels: p.vowels.filter((_, i) => i !== idx) });

  const addStructure = () => {
    if (!newStructure.trim()) return;
    onUpdate({ ...p, syllableStructures: [...p.syllableStructures, newStructure.trim()] });
    setNewStructure('');
  };
  const removeStructure = (idx) => onUpdate({ ...p, syllableStructures: p.syllableStructures.filter((_, i) => i !== idx) });

  const generateWords = () => {
    const { consonants, vowels, syllableStructures } = p;
    if (!consonants?.length || !vowels?.length || !syllableStructures?.length) return;
    const words = [];
    for (let i = 0; i < 10; i++) {
      const numSyl = Math.floor(Math.random() * 3) + 1;
      let word = '';
      for (let s = 0; s < numSyl; s++) {
        const structure = syllableStructures[Math.floor(Math.random() * syllableStructures.length)];
        for (const ch of structure) {
          if (ch === 'C') word += consonants[Math.floor(Math.random() * consonants.length)];
          else if (ch === 'V') word += vowels[Math.floor(Math.random() * vowels.length)];
        }
      }
      words.push(word);
    }
    setGenerated(words);
  };

  const Chip = ({ label, onRemove }) => (
    <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-mono" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
      {label}
      <button onClick={onRemove} className="opacity-50 hover:opacity-100"><X className="h-3 w-3" /></button>
    </span>
  );

  const AddRow = ({ value, setValue, onAdd, placeholder }) => (
    <div className="flex items-center gap-1">
      <Input value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => e.key === 'Enter' && onAdd()} placeholder={placeholder} className="w-16 h-7 text-sm font-mono" />
      <Button size="sm" variant="ghost" onClick={onAdd}><Plus className="h-3 w-3" /></Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <Label className="text-base font-semibold">Consonants</Label>
        <div className="mt-2 flex flex-wrap gap-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {p.consonants?.map((c, i) => <Chip key={i} label={c} onRemove={() => removeConsonant(i)} />)}
          <AddRow value={newConsonant} setValue={setNewConsonant} onAdd={addConsonant} placeholder="+" />
        </div>
      </div>

      <div>
        <Label className="text-base font-semibold">Vowels</Label>
        <div className="mt-2 flex flex-wrap gap-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {p.vowels?.map((v, i) => <Chip key={i} label={v} onRemove={() => removeVowel(i)} />)}
          <AddRow value={newVowel} setValue={setNewVowel} onAdd={addVowel} placeholder="+" />
        </div>
      </div>

      <div>
        <Label className="text-base font-semibold">Syllable Structures</Label>
        <p className="text-xs mb-2" style={{ color: 'hsl(var(--muted-foreground))' }}>C = consonant, V = vowel. Examples: CV, CVC, CCV, V</p>
        <div className="mt-2 flex flex-wrap gap-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {p.syllableStructures?.map((s, i) => <Chip key={i} label={s} onRemove={() => removeStructure(i)} />)}
          <div className="flex items-center gap-1">
            <Input value={newStructure} onChange={e => setNewStructure(e.target.value)} onKeyDown={e => e.key === 'Enter' && addStructure()} placeholder="CVC" className="w-20 h-7 text-sm font-mono" />
            <Button size="sm" variant="ghost" onClick={addStructure}><Plus className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>

      <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
        <div className="flex items-center justify-between">
          <Label className="text-base font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4" /> Word Generator</Label>
          <Button size="sm" onClick={generateWords} disabled={!p.consonants?.length || !p.vowels?.length || !p.syllableStructures?.length}>Generate 10 Words</Button>
        </div>
        {generated.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {generated.map((w, i) => (
              <span key={i} className="rounded-md px-3 py-1 text-sm font-mono" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>{w}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}