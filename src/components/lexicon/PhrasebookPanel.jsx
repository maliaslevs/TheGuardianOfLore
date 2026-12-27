import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SentenceStructureEditor from '@/components/lexicon/SentenceStructureEditor';
import Translator from '@/components/lexicon/Translator';

export default function PhrasebookPanel({ phrasebook, onUpdate, lexemes, sentenceStructure, onUpdateSentenceStructure, languageName }) {
  const phrases = phrasebook || [];

  const addPhrase = () => onUpdate([...phrases, { phrase: '', translation: '', notes: '' }]);
  const updatePhrase = (idx, field, value) => {
    const next = [...phrases];
    next[idx] = { ...next[idx], [field]: value };
    onUpdate(next);
  };
  const removePhrase = (idx) => onUpdate(phrases.filter((_, i) => i !== idx));

  return (
    <div className="space-y-6">
      <SentenceStructureEditor structure={sentenceStructure} onUpdate={onUpdateSentenceStructure} />

      <Translator lexemes={lexemes || []} sentenceStructure={sentenceStructure} languageName={languageName} />

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{phrases.length} phrase{phrases.length !== 1 ? 's' : ''}</h3>
          <Button onClick={addPhrase} size="sm" className="gap-2"><Plus className="h-4 w-4" /> Add Phrase</Button>
        </div>

        {phrases.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16" style={{ borderColor: 'hsl(var(--border))' }}>
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No phrases yet. Add common expressions, greetings, and useful sentences.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {phrases.map((ph, idx) => (
              <div key={idx} className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Conlang</Label>
                    <Input value={ph.phrase} onChange={e => updatePhrase(idx, 'phrase', e.target.value)} placeholder="Conlang phrase..." className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Translation</Label>
                    <Input value={ph.translation} onChange={e => updatePhrase(idx, 'translation', e.target.value)} placeholder="Translation..." className="mt-1" />
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Input value={ph.notes || ''} onChange={e => updatePhrase(idx, 'notes', e.target.value)} placeholder="Notes (optional)..." className="flex-1 text-xs" />
                  <button onClick={() => removePhrase(idx)} className="p-1.5 hover:opacity-70"><Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}